# Unity rules

These add to the shared rules.

**U1. `Component` suffix.** Every class that derives from `MonoBehaviour`, directly or not, ends in `Component`, and so does its file. `ScriptableObject` classes do not.

**U2. Private serialized fields.** `[SerializeField] private float radius;` instead of a public field, unless other code must set it.

**U3. Runtime never references editor.** Editor code sits in its own editor-only assembly. `UnityEditor` in a runtime file is a violation even inside `#if UNITY_EDITOR`, unless Unity offers no other way.

**U4. No component lookups per frame.** Cache `GetComponent`, `Find` and `Camera.main` in `Awake` or `OnEnable`.

**U5. `==` for Unity objects.** `?.`, `??` and `is null` skip Unity's check for destroyed objects. Use `if (target == null)`. This limits shared rule 13.

**U6. Renaming serialized fields.** A rename loses saved values. Use `FormerlySerializedAs`, or update the assets in the same change, and say which.

**U7. Life cycle order.** `Awake`, `OnEnable`, `Start`, `FixedUpdate`, `Update`, `LateUpdate`, `OnDisable`, `OnDestroy`. They stay `private` unless a base class needs otherwise.

**U8. Follow the project's async style.** Coroutines, `Awaitable` or UniTask: use the one that is there, and stop the work when the object is destroyed.
