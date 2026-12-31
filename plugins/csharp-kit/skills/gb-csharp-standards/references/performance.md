# Performance rules

Off by default. They apply to code that the repository or the user marks as performance-critical, and to nothing else.

**P1. Measure first.** Name the workload and the number before and after. Without a number, prefer the readable version.

**P2. No allocation in hot paths.** No LINQ, captured lambdas, boxing, string building or new collections per call or per frame. Reuse buffers; use `Span<T>` and pools in .NET.

**P3. Data close together.** Structs in arrays instead of object graphs, when the loop reads many of them.

For Unity, also:

**P4. Burst and Jobs** for heavy numeric work. The job is a `[BurstCompile]` struct in its own file, and its inputs are marked `[ReadOnly]`.

**P5. Native collections with an owner.** `Allocator.Temp` within a method, `Allocator.TempJob` for a job and disposed when it completes, `Allocator.Persistent` for a cache and disposed in `OnDestroy` or `Dispose`. Every path disposes, including the one that throws.

**P6. No schedule followed by `Complete()` at once,** unless the work is large enough to gain from parallel execution and the caller needs the result now.
