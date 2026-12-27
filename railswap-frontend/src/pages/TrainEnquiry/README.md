# Train Enquiry UI Refresh

## Included files
- `TrainEnquiry.tsx`
- `CoachPosition.tsx`
- `Diverted.tsx`
- `LiveStation.tsx`
- `SpotYourTrain.tsx`
- `TrainEnquiry.css`

The five TSX files are complete TSX-compatible copies of the supplied React components. Their JSX, validations, loading/error states, result rendering, and service calls are retained. `// @ts-nocheck` is included because the original service response contracts and API typings were not supplied; remove it after adding concrete response interfaces to the API service.

## Installation
Replace the corresponding original component and stylesheet files with these files. Keep the stylesheet next to the five components (or update each stylesheet import if your project stores styles elsewhere).

## Existing service methods preserved
- `TrainEnquiry`, `Diverted`, and `SpotYourTrain`: `api.getLiveTrain(...)`
- `LiveStation`: `api.getLiveStation(...)`
- `CoachPosition`: `api.getCoachPosition(...)`

No API/service changes are required by this visual refresh. The existing API service implementation was not uploaded, so no speculative service code has been added.

## Navigation paths already used by the components
- `/train-enquiry`
- `/train-enquiry/spot-train`
- `/train-enquiry/live-station`
- `/train-enquiry/coach-position`
- `/train-enquiry/diverted`

The page components already contain cross-links to the related tools. Keep these route paths registered in your app's React Router configuration. The router configuration was not among the uploaded files, so it is not changed here.

## Responsive and accessibility updates
The stylesheet retains the original selectors and adds a modern visual override layer with 900px, 650px, and 420px breakpoints, visible keyboard focus rings, improved contrast, and reduced-motion handling.
