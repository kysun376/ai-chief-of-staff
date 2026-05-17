from exa_py import Exa
from app.config import get_settings

settings = get_settings()


def _client() -> Exa:
    return Exa(api_key=settings.exa_api_key)


def generate_dossier(name: str, company_domain: str) -> dict:
    exa = _client()
    result = {"name": name, "recent_news": [], "linkedin_summary": None, "recent_content": []}

    if not name:
        return result

    try:
        news = exa.search(
            f"{name} {company_domain}",
            num_results=4,
            type="neural",
            use_autoprompt=True,
        )
        result["recent_news"] = [
            {"title": r.title, "url": r.url, "published_date": r.published_date}
            for r in news.results
        ]
    except Exception:
        pass

    try:
        li = exa.search(
            f"site:linkedin.com/in {name}",
            num_results=1,
            use_autoprompt=True,
        )
        if li.results:
            result["linkedin_summary"] = li.results[0].text[:800] if li.results[0].text else None
    except Exception:
        pass

    return result


def search_news(query: str, num_results: int = 5) -> list[dict]:
    exa = _client()
    try:
        resp = exa.search(query, num_results=num_results, type="neural")
        return [{"title": r.title, "url": r.url, "text": (r.text or "")[:500]} for r in resp.results]
    except Exception:
        return []
