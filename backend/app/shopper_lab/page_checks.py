"""Direct comparisons for changes a shopper cannot observe in the page body."""
import re

# Map each named implementation to its published HTML value. These checks report
# the actual change and do not infer search rankings or customer behavior.
FIELDS = (
    ("description", "Search description", r"meta[- ]description"),
    ("title", "Browser title", r"(?:title tag|page title|seo title|browser title)"),
    ("canonical", "Canonical page address", r"canonical (?:tag|url|link)"),
    ("og_image", "Social sharing image", r"(?:og:image|open graph image|social sharing image)"),
    ("robots", "Page indexing instructions", r"(?:meta robots|robots meta|noindex tag)"),
    ("lang", "Document language", r"(?:html lang|language attribute)"),
)


def page_metadata(soup):
    def meta(attr, key):
        node = soup.find("meta", attrs={attr: re.compile("^" + key + "$",re.I)})
        return str(node.get("content") or "")[:2048] if node else ""
    canonical = soup.select_one('link[rel~="canonical"]')
    return {"title": soup.title.get_text(" ",strip=True)[:300] if soup.title else "",
            "description": meta("name","description"), "robots": meta("name","robots"),
            "og_image": meta("property","og:image"), "canonical": canonical.get("href","")[:2048] if canonical else "",
            "lang": str(soup.html.get("lang") or "")[:100] if soup.html else ""}


def compare_metadata(card, current, staged):
    queried = [(key, label) for key,label,pattern in FIELDS if re.search(pattern,card.title,re.I)]
    if not queried:
        return None
    cite = next((c for c in card.citations if c.snippet and c.source_type in {"keenable_fetch","keenable_search","time_machine"}), None)
    pairs = [{"field":label, "before":current["metadata"].get(key,""), "after":staged["metadata"].get(key,"")}
             for key,label in queried] if staged else []
    return {"kind":"page_check", "status":"checked" if staged else "needs_input",
            "reason":"" if staged else "Supply a changed preview page or saved HTML to compare these published page settings.",
            "task":"Compare " + ", ".join(label.lower() for _,label in queried) + " in the two page sources.",
            "source_url":cite.url if cite else "", "source_text":cite.snippet if cite else "",
            "profiles":[], "checks":pairs, "change":None, "success":None, "before":"", "after":""}
