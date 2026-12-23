import { gridSuite } from "./testGrids";

gridSuite("app", ["ai/jobs", "approval-links", "billing/credits", "designs", "inbox", "media", "members", "plans", "posts"].map((p) => `/api/app/${p}`));
