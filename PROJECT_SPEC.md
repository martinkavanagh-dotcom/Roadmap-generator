# Project Specification: Roadmap Generator

## 1. Overview
A standalone Google Apps Script web application that allows teams to generate, manage, and visualize commercial and delivery roadmaps without requiring Jira integration.

Users can:
1. Import standardized data from any Google Sheet.
2. Automatically create/update a dedicated tab inside a centralized Workplan Google Sheet.
3. Add and edit milestones manually via intuitive browser modals.
4. Categorize workstreams into canonical **Now**, **Next**, and **Later** horizons.
5. Track delivery status with UAT, Live, and Completed checkboxes.
6. Sync the state directly to the centralized Workplan sheet for portal integration.

## 2. Requirements Traceability Matrix

| ID | Category | Description | Verification Method |
| :--- | :--- | :--- | :--- |
| **REQ-001** | Architecture | Standalone web app, free of product/platform silos and Jira sync dependencies. | Code audit & unit tests |
| **REQ-002** | UI/UX | Canonical Now / Next / Later matrix with responsive layout, OSTTRA styling, and search/filter. | Browser UAT |
| **REQ-003** | Ingestion | Import from standardized Google Sheet with columns: `ID`, `Workstream`, `Milestone`, `Date`, `UAT`, `Live`, `Completed`. | Automated backend tests |
| **REQ-004** | Manual Entry | "Add Milestone" modal allowing users to create new items without needing an external sheet. | Backend & UI UAT |
| **REQ-005** | Editing | Interactive editing of existing milestones (Workstream, Title, Horizon, Status checkboxes). | State management tests |
| **REQ-006** | Central Sync | "Sync to Workplan" saves/syncs workstream items into dedicated tabs in the centralized Workplan Google Sheet. | Automated backend tests |
| **REQ-007** | Quality | Complete unit test coverage using Node test runner (`node --test`). | Test suite |
| **REQ-008** | Delivery | Forge-compliant UAT execution and audit reports. | UAT suite |

## 3. Standard Sheet Column Schema
- `ID`: Unique identifier (e.g. `WS-001` or auto-generated)
- `Workstream`: Name of the team, functional domain, or stream
- `Milestone`: Title / deliverable description
- `Date`: Target completion date or Quarter (e.g., `2026-Q1`, `2026-03-31`, `Q2 2026`)
- `UAT`: Boolean / Checkbox (TRUE/FALSE)
- `Live`: Boolean / Checkbox (TRUE/FALSE)
- `Completed`: Boolean / Checkbox (TRUE/FALSE)
- `Horizon` (Optional): Explicit `Now`, `Next`, or `Later` override. If omitted, inferred from `Date`.
