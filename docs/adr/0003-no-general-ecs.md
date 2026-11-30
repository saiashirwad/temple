# No general-purpose ECS

We use no ECS library (bitECS, koota, miniplex) and build no general entity-component system. The thousands of static instances (trees, grass, stones, buildings) already live in GPU instance tables and never touch JS per frame. The things with behaviour number in the dozens: Dholes, the Herd, the watcher and townsfolk. Each kind gets one struct-of-arrays table grouped by the operation that consumes it, plus flat systems over it. Query indirection would cost agent tokens without buying performance at this scale. Revisit if behaving things reach the hundreds.
