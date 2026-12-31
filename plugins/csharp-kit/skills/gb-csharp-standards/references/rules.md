# Shared C# rules

The number is the rule's name in reviews.

**1. No underscore prefixes.** `count`, not `_count`. This includes private fields.

**2. Standard casing.** `PascalCase` for types, methods, properties, events and constants. `camelCase` for fields, parameters and locals. `I` before interfaces, `T` before type parameters.

**3. Full names.** `distance`, `position`, `index`; not `dist`, `pos`, `idx`, `tmp`, `cnt`, `val`. Common terms such as `Id`, `Url`, `Html` and `Http` are fine, and so are `x`, `y`, `z` for coordinates.

**4. No comments.** Rename or extract until the code explains itself. Commented-out code is deleted. Three exceptions:

- **XML documentation in public libraries.** When a library publishes documentation for its users, `///` is allowed on its `public` and `protected` members, and required if the project enforces it. A project counts as such when its notes say so, or when it sets `GenerateDocumentationFile` without suppressing `CS1591`. Internal and private members, and ordinary `//` comments, stay under the rule. A good summary says what a caller cannot see from the signature: units, limits, exceptions, ownership.
- Licence headers that the licence or the project requires.
- Generated files.

**5. `var` when the type is visible** on the right side: `new`, a cast, a literal, a generic call that names the type. Keep the type when `var` would change it, as in `long total = 0;`, and when a reader would have to look it up, as in `int index = FindSlot();`.

**6. Explicit access modifiers** on every type and member where the language allows one. Interface members stay without.

**7. Member order.** Constants, fields, properties, constructors, public methods, protected methods, private methods, nested types. Events go with properties; internal methods with public ones. In Unity, life cycle methods come before the public methods.

**8. Early exit.** Guard clauses instead of nesting, also when one `if` wraps the rest of a method. In loops, `continue` for what does not apply:

```csharp
foreach (var order in orders)
{
    if (!order.IsPaid) continue;
    if (order.IsShipped) continue;

    Ship(order);
}
```

**9. Allman braces.** The opening brace is on its own line. A one-line guard may do without braces.

**10. One top-level type per file**, and the file has the type's name.

**11. No duplicated logic.** Repeated behaviour, validation, setup or assertions move to one place: a private method within a file, a shared type across files. This includes tests. Similar-looking code that changes for different reasons is not duplication.

**12. Short methods.** Above about 50 lines, look for a part with a name of its own.

**13. Compact forms where they read better:** auto-properties, expression-bodied computed properties, `?.` and `??`, string interpolation. In logging calls, use the logger's message template instead of interpolation.
