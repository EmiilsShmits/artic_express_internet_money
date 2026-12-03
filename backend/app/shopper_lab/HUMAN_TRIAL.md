# Run the human checkout experiment

The archive contains two reviewed offer-page variants, a standalone FastAPI app and this guide. Deploy it on your own HTTPS origin and send it real visitor traffic when you are ready to sell the product. The live store and trial database remain under your control.

1. Review both variants in `experiment.json`. Confirm that your business can fulfill the offer. In your live CREEM store, choose an existing, active product with exactly the exported name, EUR price and billing schedule. The app checks this at startup and immediately before checkout.
2. Install Python 3.10+ with `python -m pip install fastapi uvicorn httpx` in a virtual environment on the deployment host. Keep all three archive files together. Provide the following variables through your hosting secret manager.

| Variable | Value |
| --- | --- |
| TRIAL_ENABLE_LIVE | Set to YES to allow real sales |
| TRIAL_PRODUCT_ID | Live product ID for this offer |
| TRIAL_CREEM_KEY | Dedicated live store key with product read and checkout write |
| TRIAL_WEBHOOK_SECRET | Signing secret for this live trial's webhook endpoint |
| TRIAL_METRICS_TOKEN | Random secret for reading experiment results |
| TRIAL_DB | Optional absolute path on a writable persistent volume. The default is trial.sqlite3 beside the app |

3. Register your HTTPS `/creem-webhook` endpoint for the live `checkout.completed` event in CREEM and supply its signing secret. From the extracted directory, run `uvicorn human_trial:create_app --factory` behind your HTTPS proxy. Forward the public storefront path `/` and `/checkout` to the app. The checkout button uses the selected product's configured CREEM success destination. The webhook records completed payments even if visitors close their browsers.
4. Send participating visitors to `/`. Each new browser gets a random variant and an opaque, secure 90-day cookie. Returning browsers keep their assignment. Exclude staff, QA and advertising crawlers from the incoming audience. Synthetic Simplefix runs use separate sandbox pages and a CREEM test checkout. The trial filters recognizable automated clients, but a browser cookie cannot identify a unique person or prove a visitor is human.
5. Request `GET /metrics` with `Authorization: Bearer <TRIAL_METRICS_TOKEN>`. For each arm, the result gives assigned browsers, browsers with at least one signed paid checkout, and their ratio. Repeat webhook deliveries and additional purchases count once per browser. Resend missed events from CREEM if the deployment is unavailable. Keep the same database across restarts to preserve assignments. Use a fresh database when changing the offer or variants.

Choose a sample size and stopping rule before sending traffic. The counts describe purchases during this trial. Refunds, subsequent subscription revenue and customer lifetime value are separate measures.
