# Shortlist research

In **Saved names**, choose up to four names and select **Research shortlist**. A collection with one saved name opens that name directly. Choose the sources you want to check, review the query shown for each name, and select **Check public records**.

Each selected service receives the query displayed in the dashboard. The app keeps the results in the open dialog. Use **Stop checks** to keep the records already returned and stop the queued checks. Closing the dialog ends the session.

| Source | Query and interpretation |
| --- | --- |
| Verisign .com registry | The app derives an ASCII domain label and appends `.com`. It uses Verisign’s RDAP lookup and confirms a registration response against the exact domain. The dashboard links to ICANN Lookup for follow-up. [IANA RDAP bootstrap](https://www.iana.org/assignments/rdap-dns) · [ICANN lookup FAQ](https://lookup.icann.org/en/faq) |
| Public npm registry | The app derives a lowercase, unscoped package name. Spaces and underscores become hyphens. The check uses the abbreviated package metadata endpoint and confirms the returned package name and versions. A registry “Not found” response means npm returned no public record for that spelling. [npm registry metadata](https://github.com/npm/registry/blob/main/docs/responses/package-metadata.md) · [npm package naming rules](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#name) |
| GitHub repositories | The app searches the displayed spelling within repository names and compares the returned names case-insensitively. An incomplete or truncated reply leaves a missing match unknown. Repository names can recur under different owners. [GitHub repository search](https://docs.github.com/en/rest/search/search#search-repositories) |
| GitHub profiles | The app checks the displayed ASCII handle through GitHub’s public user endpoint. A returned profile must match the requested login. [GitHub user lookup](https://docs.github.com/en/rest/users/users#get-a-user) |
| Bluesky and Mastodon | The app sends the displayed words to Bluesky’s public actor search and mastodon.social’s account search. These results are search suggestions and cover each service’s visible index. A Mastodon result can differ across instances. [Bluesky actor search](https://docs.bsky.app/docs/api/app-bsky-actor-search-actors) · [Mastodon search](https://docs.joinmastodon.org/methods/search/#v2) |

Missing public records leave domain registrability, package and account availability, and trademark clearance unverified. Timeouts, rate limits, and unreadable replies are shown as unknown or unavailable. Some names need a different spelling for services that use ASCII identifiers.

Use **Official trademark registers** to open the trademark authorities’ own search tools. Those searches are separate from the dashboard’s public record checks. [USPTO Trademark Search](https://tmsearch.uspto.gov/) · [WIPO Global Brand Database](https://branddb.wipo.int/) · [EUIPO TMview](https://www.tmdn.org/tmview/)
