# Deployment

- Repository: https://github.com/sahiljangra12/proof-gravity
- Site: https://sahillab.com/proof-gravity/ (GitHub Pages, source: GitHub Actions). GitHub forwards https://sahiljangra12.github.io/proof-gravity/ to it, because the main site of this account uses that domain. Nothing was changed there.
- No domain or CNAME of its own, no Netlify, no secrets.

**Roll back:** `git revert <commit>` and push. Or open the last good run of "Test and deploy" and choose "Re-run all jobs".
**Rebuild from nothing:** clone, `npm ci`, `npm test`, `npm run build`. Everything the site needs is in the repository.

**Cost:** 0 per month. Standard GitHub Actions runners and Pages are free for public repositories. The metadata services are free and are used with pauses between requests. Costs would arise only from a private repository, a domain or AI evaluations.
