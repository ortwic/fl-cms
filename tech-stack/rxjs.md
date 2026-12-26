# RxJS

On top of the [style guide](../style-guide.md).

- State and streams run through RxJS.
- Derived streams get `shareReplay` (central instances `refCount: false`, Firestore listeners `refCount: true`).
- `BehaviorSubject` stays private.
