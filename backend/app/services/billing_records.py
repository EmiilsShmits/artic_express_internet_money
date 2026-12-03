"""Server-issued live checkout bindings and recoverable copies of purchased reports."""
import json
import time

from app.models import FullAuditReport
from app.services.job_store import ResearchJob


class BillingRecords:
    def __init__(self, watches):
        self.watches = watches

    def bind(self, job, plan, checkout_id, product):
        if not checkout_id or not product:
            raise ValueError("Missing checkout or product identifier")
        with self.watches._db(write=True) as db:
            db.execute("""INSERT INTO paid_reports(job,report,dossier) VALUES (?,?,?)
                       ON CONFLICT(job) DO UPDATE SET report=excluded.report,dossier=excluded.dossier""",
                       (job.job_id, job.report.model_dump_json(), job.dossier_text))
            db.execute("INSERT INTO checkout_bindings(id,job,plan,product) VALUES(?,?,?,?)",
                       (checkout_id, job.job_id, plan, product))

    def load(self, job_id, cached=None):
        if not self.watches.path.exists():
            return cached
        with self.watches._db() as db:
            columns = "r.report,r.dossier," if cached is None else ""
            record = db.execute(f"""SELECT {columns}
                EXISTS(SELECT 1 FROM checkout_bindings c WHERE c.job=r.job AND paid=1) unlocked,
                (SELECT subscription FROM checkout_bindings c WHERE c.job=r.job AND paid=1 AND active=1
                    ORDER BY rowid DESC LIMIT 1) subscription,
                coalesce(b.entitled,0) entitled, s.telemetry FROM paid_reports r LEFT JOIN billing b ON b.job=r.job
                LEFT JOIN pro_setup s ON s.job=r.job
                WHERE r.job=?""", (job_id,)).fetchone()
        if not record:
            return cached
        if cached is None:
            cached = ResearchJob(job_id, status="completed", progress_pct=100, current_stage="completed",
                                 report=FullAuditReport.model_validate_json(record["report"]),
                                 dossier_text=record["dossier"])
        if not cached or not cached.report:
            return cached
        cached.watch_subscription_id = record["subscription"]
        cached.report.unlocked = bool(record["unlocked"])
        cached.report.monitoring_active = bool(record["subscription"] and record["entitled"])
        if record["telemetry"]:
            cached.report.engine_telemetry.update(json.loads(record["telemetry"]))
        return cached

    def claim_pro_setup(self, job_id):
        """Give one worker a short recoverable lease for paid-plan provisioning."""
        now = time.time()
        with self.watches._db(write=True) as db:
            claim = db.execute("""INSERT INTO pro_setup(job,lease_until) VALUES(?,?) ON CONFLICT(job)
                DO UPDATE SET lease_until=excluded.lease_until
                WHERE telemetry IS NULL AND lease_until < ?""", (job_id, now + 90, now))
            return claim.rowcount == 1

    def finish_pro_setup(self, job):
        fields = ("verda_brain_mode", "memo_training_status", "verda_brain_compiled")
        telemetry = {k: job.report.engine_telemetry[k] for k in fields if k in job.report.engine_telemetry}
        with self.watches._db(write=True) as db:
            db.execute("UPDATE pro_setup SET telemetry=?,lease_until=0 WHERE job=?", (json.dumps(telemetry),job.job_id))

    def checkout(self, checkout_id):
        with self.watches._db() as db:
            row = db.execute("SELECT * FROM checkout_bindings WHERE id=?", (checkout_id,)).fetchone()
            return dict(row) if row else None

    def latest(self, job_id, plan):
        with self.watches._db() as db:
            row = db.execute("SELECT id FROM checkout_bindings WHERE job=? AND plan=? ORDER BY rowid DESC LIMIT 1",
                             (job_id, plan)).fetchone()
            return row[0] if row else None

    def subscription(self, sub_id):
        with self.watches._db() as db:
            row = db.execute("SELECT * FROM checkout_bindings WHERE subscription=?", (sub_id,)).fetchone()
            return dict(row) if row else None

    def payment(self, binding, sub_id=None, *, active=False, terminal=False):
        """Atomically bind a paid order and recalculate the watch entitlement across its subscriptions."""
        job = binding["job"]
        with self.watches._db(write=True) as db:
            # A terminal cancellation cannot be undone by a delayed checkout return or webhook.
            paid = db.execute("""UPDATE checkout_bindings SET paid=1,subscription=?,active=(? AND terminal=0),
                         terminal=(terminal OR ?) WHERE id=? AND (subscription IS NULL OR subscription=?)""",
                       (sub_id, bool(active and not terminal), terminal, binding["id"], sub_id))
            if not paid.rowcount:
                return False
            if sub_id:
                available = db.execute("""SELECT subscription FROM checkout_bindings WHERE job=? AND active=1
                                        ORDER BY rowid DESC LIMIT 1""", (job,)).fetchone()
                db.execute("""INSERT INTO billing VALUES (?,?) ON CONFLICT(job) DO UPDATE SET entitled=excluded.entitled""",
                           (job, bool(available)))
                if not available:
                    db.execute("""UPDATE watch SET enabled=0,due=NULL,error=0,revision=revision+1,
                               message='Your watch is paused because your monitoring plan is inactive.' WHERE job=?""",
                               (job,))
                else:
                    db.execute("""UPDATE watch SET subscription_id=?, revision=revision+1
                               WHERE job=? AND subscription_id IS NOT ?""", (available[0], job, available[0]))
            current = db.execute("SELECT active FROM checkout_bindings WHERE id=?", (binding["id"],)).fetchone()[0]
        self.watches._wake.set()
        return bool(current) if sub_id else True
