# Report outline (map onto the prescribed Sai University format)

1. Objectives & problem statement
2. System design - architecture diagram (Browser -> Express REST API -> MongoDB), use-case diagram, request flow for "submit claim"
3. Implementation - frontend modules, middleware chain, auth flow (JWT cookie), claim approval logic, custom features
4. Database - collections User / Item / Claim, fields, indexes, ER diagram
5. Screenshots - home, search, report form + duplicate alert, item/claim, dashboard, admin charts
6. Testing - Postman table (18 tests), runner screenshot, manual responsive tests
7. Deployment - Atlas + Render steps, live URL
8. Results & conclusion
9. References
10. AI-use disclosure

# Viva cheat-sheet
- Why JWT in httpOnly cookie? XSS can't read it; SameSite=Lax blocks CSRF.
- How are claims kept unique? Compound unique index {item, claimant}.
- What happens on approve? Item -> claimed, other pending claims auto-rejected.
- Duplicate alert logic? `GET /items/duplicates` - same category, last 60 days, keyword overlap; opposite type = possible match, same type = duplicate.
- Likely small modification: add a new category/building (edit arrays in `models/Item.js`) or a new sort option (`SORTS` in `routes/items.js`).
