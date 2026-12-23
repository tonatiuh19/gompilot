import { gridSuite } from "./testGrids";

gridSuite("admin", ["ai-usage", "audit", "emails", "payments", "publishing", "tenants", "users", "waitlist"].map((p) => `/api/admin/${p}`));
