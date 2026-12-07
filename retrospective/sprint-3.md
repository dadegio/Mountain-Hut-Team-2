# Sprint 3 Retrospective - Team 02

- [Process measures](#1-process-measures)
- [Quality measures](#2-quality-measures)
- [General assessment](#3-assessment)

## 1. Process Measures

### 1.1 Macro Statistics

- Number of stories committed vs done: **5** committed, **5** done.
- Total points committed vs done: **17** committed, **17** done.
- Number of hours planned vs spent (as a team): **99h 00m** planned, **99h 10m** spent.

Our DoD (Definition of Done):

1. All acceptance criteria (including any PO clarifications) satisfied.
2. Code present on GitHub and merged into `dev`.
3. Code review completed.
4. Unit Tests passing.
5. Integration Tests passing.
6. End-to-End tests performed and passing.
7. CI pipeline passing (build, lint, and static analysis checks).

### 1.2 Detailed Statistics

| Story   | # Tasks | Points | Hours est. | Hours actual |
| :------ | :------ | :----- | :--------- | :----------- |
| **#0**  | 23      | -      | 51h 00m    | 54 3m        |
| **#12** | 7       | 3      | 9h 30m     | 8h 20m       |
| **#21** | 6       | 3      | 8h 00m     | 7h 02m       |
| **#22** | 6       | 3      | 7h 45m     | 7h 00m       |
| **#23** | 7       | 3      | 9h 00m     | 9h 45m       |
| **#24** | 9       | 5      | 13h 45m    | 13h 00m      |

#### 1.2.1 Hours per Task (Average, Standard Deviation)

| Member          | Time (min) | # Tasks | Average | StDev  |
| --------------- | ---------- | ------- | ------- | ------ |
| Alice Nicotra   | 1050       | 15      | 1h 10m  | 0h 58m |
| Davide Giordano | 950        | 13      | 1h 13m  | 0h 33m |
| Elif Guney      | 960        | 13      | 1h 13m  | 0h 43m |
| Eren Altuntas   | 705        | 10      | 1h 10m  | 0h 43m |
| Giacomo Viviano | 895        | 13      | 1h 08m  | 1h 06m |
| Leonardo Miani  | 1180       | 14      | 1h 24m  | 1h 06m |

#### 1.2.2 Total task estimation error ratio

$$
    \frac{\sum_i \text{estimation}_{\text{task}_i}}{\sum_i \text{spent}_{\text{task}_i}} - 1 = \frac{\text{99h 00m}}{\text{99h 10m}} - 1 = -0.002
$$

#### 1.2.3 Absolute relative task estimation error

$$
    \frac{1}{n} \sum_{i=1}^{n} \left| \frac{\text{spent}_{\text{task}_i}}{\text{estimation}_{\text{task}_i}} - 1 \right| = \frac{1}{58} \sum_{i=1}^{58} \left| \frac{\text{spent}_{\text{task}_i}}{\text{estimation}_{\text{task}_i}} - 1 \right| = 0.204
$$

## 2. Quality Measures

### 2.1 Unit Testing

- Total hours estimated: 8h 15m
- Total hours spent: 6h 30m
- Number of automated unit test cases: 798 (292 backend, 506 frontend)
- Coverage:
  - Backend (unit and integration tests): 96.60% statements, 94.78% branches, 93.77% functions, 96.98% lines.
  - Frontend (unit tests): 92.26% statements, 87.47% branches, 91.91% functions, 93.85% lines.

### 2.2 Integration Testing

- Total hours estimated: 5h 00m
- Total hours spent: 4h 15m

### 2.3 E2E Testing

- Total hours estimated: 6h 00m
- Total hours spent: 4h 45m

### 2.4 Code Review

- Total hours estimated: 10h 00m
- Total hours spent: 10h 07m

### 2.5 Technical Debt Management

**Strategy adopted**. We started by reviewing our SonarCloud analysis, which flagged several medium-severity security and reliability issues alongside minor code duplication. We created dedicated YouTrack tasks to resolve all security and reliability findings, while intentionally leaving the duplication unaddressed since it was confined to inherently repetitive test suites and database seed files.

Additionally, we replaced our manually maintained `openapi.yaml` file with automated, route-driven OpenAPI generation. This task took longer than estimated because annotating the routes surfaced underlying backend technical debt, such as duplicated logic and structural inconsistencies, requiring a substantial refactor.

- Total hours estimated at sprint planning: 2h 30m
- Total hours spent: 3h 35m

## 3. Assessment

### 3.1 Estimation Errors

> What caused your errors in estimation (if any)?

The main cause of estimation errors was the extra integration work that we did not consider during sprint planning. Story branches were not regularly updated with `dev`, which caused most merge conflicts to appear during the last days of the sprint.

Additionally, the OpenAPI documentation task took significantly longer than anticipated because it surfaced existing technical debt in the backend, such as duplicated logic, requiring a substantial refactor.

### 3.2 Lessons Learned

> What lessons did you learn (both positive and negative) in this sprint?

- At the start of the sprint, we decided to merge PRs freely into the story branch and defer code reviews until the entire feature was implemented. In practice, this caused significant cognitive overload compared to reviewing smaller PRs as soon as they are opened.
- This approach also led to larger merge conflicts to be resolved, which were especially time consuming at the end, since we forgot to periodically sync `dev` with the story branches.
- On the positive side, agreeing upfront on API contracts (specifically the structure of the returned JSON objects) allowed front-end and back-end developers to work in parallel on dependent tasks without blocking each other.

### 3.3 Improvement Goals

#### 3.3.1 Achieved

> Which improvement goals set in the previous retrospective were you able to achieve?

We achieved the goal of finishing all the most time consuming tasks a couple days earlier than the last sprint.

#### 3.3.2 Not Achieved

> Which ones you were not able to achieve? Why?

We introduced a defined branch organization (story, feature, testing and fix branches) with a written workflow, as planned in the previous retrospective, but it didn't work as we thought. Conflicts did not decrease much in number (15 merges with conflicts against 17 in Sprint 2), but they were concentrated at the end of the sprint and were much larger.

#### 3.3.3 For the next sprint

> Improvement goals for the next sprint and how to achieve them (technical tasks, team coordination, etc.)

Our main goal for the next sprint is still to improve our git branching and code review workflow.

In earlier sprints, creating one branch per task resulted in excessive granularity, especially for small or tightly coupled tasks (e.g., database updates and the APIs consuming them). Our attempt to fix this with intermediate story branches and a single end-of-story code review over-complicated the workflow and led to heavy merge conflicts when story branches fell out of sync with `dev`.

The plan to achieve these goals follows a more balanced approach between what we were doing earlier and what we tried to do during this sprint:

- **Simpler Branching Structure**: For each user story, branch directly from dev using at most three focused branches: one for front-end, one for back-end, and a single branch for testing.
- **Incremental Code Reviews**: Open and review front-end and back-end Pull Requests as soon as they are ready rather than deferring reviews until the entire story is finished.

This should lead to a more streamlined QA Integration workflow, since the tester only needs to work from a single testing branch against already-reviewed code, keeping `dev` clean and integration predictable.

### 3.4 Thing we're proud of as a team

> One thing you are proud of as a Team!!

We are proud that we delivered several complex stories to `dev`, expanded our automated test suite and addressed existing technical debt.

When problems appeared during integration, the whole team collaborated to fix them, including issues affecting functionalities outside their original assignments.
