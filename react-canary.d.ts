/*
  React's <ViewTransition> ships in the React build Next vendors for the App
  Router, but its types live in the canary channel of @types/react rather than
  the stable index. This reference pulls them in project wide; without it
  ViewTransition is a runtime export with no type.

  @types/react documents this as one of the three supported ways to load them.
*/
/// <reference types="react/canary" />
