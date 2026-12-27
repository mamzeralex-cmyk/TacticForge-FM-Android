using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace TacticForge.Unity3D
{
    /// <summary>
    /// Lightweight mobile-friendly spring/Verlet goal net.
    /// The border nodes are pinned to the goal frame; an impact adds velocity
    /// only to nearby free nodes, and the spring constraints spread the wave.
    /// The goal ball is animated by the match controller, so impacts are sent
    /// explicitly when a shot reaches the net.
    /// </summary>
    public sealed class PrototypeGoalNet : MonoBehaviour
    {
        private const float GoalHalfWidth = 3.66f;
        private const float GoalHeight = 2.44f;
        private const float GoalLineZ = 52.5f;
        private const float GoalDepth = 2.5f;

        private const int BackColumns = 28;
        private const int BackRows = 10;
        private const int SideColumns = 10;
        private const int SideRows = 10;
        private const float WireWidth = 0.035f;

        private readonly List<NetPanel> panels = new List<NetPanel>();
        private bool initialized;

        public void Initialize(float goalSign, Material wireMaterial)
        {
            if (initialized)
                return;

            if (wireMaterial == null)
                throw new ArgumentNullException("wireMaterial");

            float sign = goalSign < 0f ? -1f : 1f;
            float frontZ = sign * GoalLineZ;
            float backZ = frontZ + sign * GoalDepth;

            transform.position = Vector3.zero;
            transform.rotation = Quaternion.identity;
            transform.localScale = Vector3.one;

            // Rear panel: a dense, visible grid with a flexible centre and a
            // permanently attached top, bottom and side perimeter.
            panels.Add(new NetPanel(
                transform, "Net Back", BackColumns, BackRows,
                delegate(int column, int row)
                {
                    float x = Mathf.Lerp(-GoalHalfWidth, GoalHalfWidth,
                        column / (float)BackColumns);
                    float y = Mathf.Lerp(0f, GoalHeight, row / (float)BackRows);
                    return new Vector3(x, y, backZ);
                },
                Vector3.up, Vector3.right, wireMaterial));

            // Side panels connect the posts to the rear corners.
            panels.Add(new NetPanel(
                transform, "Net Left Side", SideColumns, SideRows,
                delegate(int column, int row)
                {
                    float z = Mathf.Lerp(frontZ, backZ, column / (float)SideColumns);
                    float y = Mathf.Lerp(0f, GoalHeight, row / (float)SideRows);
                    return new Vector3(-GoalHalfWidth, y, z);
                },
                Vector3.up, Vector3.forward, wireMaterial));

            panels.Add(new NetPanel(
                transform, "Net Right Side", SideColumns, SideRows,
                delegate(int column, int row)
                {
                    float z = Mathf.Lerp(frontZ, backZ, column / (float)SideColumns);
                    float y = Mathf.Lerp(0f, GoalHeight, row / (float)SideRows);
                    return new Vector3(GoalHalfWidth, y, z);
                },
                Vector3.up, Vector3.forward, wireMaterial));

            // Roof panel joins both side panels and the crossbar.
            panels.Add(new NetPanel(
                transform, "Net Roof", BackColumns, SideColumns,
                delegate(int column, int row)
                {
                    float x = Mathf.Lerp(-GoalHalfWidth, GoalHalfWidth,
                        column / (float)BackColumns);
                    float z = Mathf.Lerp(frontZ, backZ, row / (float)SideColumns);
                    return new Vector3(x, GoalHeight, z);
                },
                Vector3.forward, Vector3.right, wireMaterial));

            initialized = true;
            Debug.Log("[TF3D][NET] Dynamic goal net initialized: rear, side and roof panels; pinned frame; spring mesh.");
        }

        /// <summary>
        /// Push the local net region in the incoming shot direction.
        /// This is called only for a shot that actually beats the goalkeeper.
        /// </summary>
        public void ApplyImpact(Vector3 hitPoint, Vector3 incomingVelocity)
        {
            if (!initialized || incomingVelocity.sqrMagnitude < 0.01f)
                return;

            Vector3 direction = incomingVelocity.normalized;
            float impactSpeed = Mathf.Clamp(incomingVelocity.magnitude * 0.18f, 3.5f, 9.5f);
            Vector3 impulseVelocity = direction * impactSpeed +
                Vector3.up * (impactSpeed * 0.035f);
            float frameTime = Mathf.Min(Time.deltaTime, 1f / 20f);
            int substeps = Mathf.Clamp(
                Mathf.CeilToInt(frameTime / (1f / 90f)), 1, 4);
            float impactStepTime = Mathf.Max(frameTime / substeps, 1f / 240f);

            for (int i = 0; i < panels.Count; i++)
                panels[i].ApplyImpact(hitPoint, impulseVelocity, impactStepTime);

            Debug.Log("[TF3D][NET] Ball impact applied at " + hitPoint +
                " with speed " + incomingVelocity.magnitude.ToString("0.0") + ".");
        }

        private bool HasActivePanelSimulation()
        {
            for (int i = 0; i < panels.Count; i++)
            {
                if (panels[i].IsSimulating)
                    return true;
            }

            return false;
        }

        private void Update()
        {
            if (!initialized || !HasActivePanelSimulation())
                return;

            float deltaTime = Mathf.Min(Time.deltaTime, 1f / 20f);
            if (deltaTime <= 0f)
                return;

            // Substeps keep fast impacts stable on variable mobile frame rates.
            int substeps = Mathf.Clamp(
                Mathf.CeilToInt(deltaTime / (1f / 90f)), 1, 4);
            float stepTime = deltaTime / substeps;

            for (int step = 0; step < substeps; step++)
            {
                for (int panelIndex = 0; panelIndex < panels.Count; panelIndex++)
                {
                    if (panels[panelIndex].IsSimulating)
                        panels[panelIndex].Simulate(stepTime);
                }
            }

            for (int panelIndex = 0; panelIndex < panels.Count; panelIndex++)
            {
                if (panels[panelIndex].HasPendingMeshUpdate)
                    panels[panelIndex].UpdateMesh();
            }
        }

        private void OnDestroy()
        {
            for (int i = 0; i < panels.Count; i++)
                panels[i].Dispose();
            panels.Clear();
        }

        private sealed class NetPanel
        {
            private struct DistanceConstraint
            {
                public int A;
                public int B;
                public float RestLength;
                public float Stiffness;
            }

            private struct RibbonLink
            {
                public int A;
                public int B;
                public Vector3 Perpendicular;
            }

            private readonly int columns;
            private readonly int rows;
            private readonly Vector3[] positions;
            private readonly Vector3[] previousPositions;
            private readonly Vector3[] restPositions;
            private readonly bool[] pinned;
            private readonly List<DistanceConstraint> constraints =
                new List<DistanceConstraint>();
            private readonly List<RibbonLink> ribbons = new List<RibbonLink>();

            private readonly Mesh mesh;
            private readonly Vector3[] meshVertices;
            private readonly int[] meshTriangles;
            private readonly float wireWidth;
            private bool isSimulating;
            private bool meshDirty;
            private int settledSubsteps;

            private const float SleepDisplacementPerStep = 0.0004f;
            private const int SleepSubsteps = 30;

            public bool IsSimulating
            {
                get { return isSimulating; }
            }

            public bool HasPendingMeshUpdate
            {
                get { return meshDirty; }
            }

            public NetPanel(
                Transform parent,
                string panelName,
                int columnCount,
                int rowCount,
                Func<int, int, Vector3> createPoint,
                Vector3 horizontalPerpendicular,
                Vector3 verticalPerpendicular,
                Material material)
            {
                columns = columnCount;
                rows = rowCount;
                wireWidth = WireWidth;

                int pointCount = (columns + 1) * (rows + 1);
                positions = new Vector3[pointCount];
                previousPositions = new Vector3[pointCount];
                restPositions = new Vector3[pointCount];
                pinned = new bool[pointCount];

                for (int row = 0; row <= rows; row++)
                {
                    for (int column = 0; column <= columns; column++)
                    {
                        int index = Index(column, row);
                        Vector3 point = createPoint(column, row);
                        positions[index] = point;
                        previousPositions[index] = point;
                        restPositions[index] = point;
                        pinned[index] = column == 0 || column == columns ||
                            row == 0 || row == rows;
                    }
                }

                BuildConstraints();
                BuildRibbons(horizontalPerpendicular, verticalPerpendicular);

                GameObject panelObject = new GameObject(panelName);
                panelObject.transform.SetParent(parent, false);
                MeshFilter filter = panelObject.AddComponent<MeshFilter>();
                MeshRenderer renderer = panelObject.AddComponent<MeshRenderer>();

                mesh = new Mesh();
                mesh.name = panelName + " Deforming Wire Mesh";
                mesh.MarkDynamic();
                meshVertices = new Vector3[ribbons.Count * 4];
                meshTriangles = BuildTriangleIndices(ribbons.Count);
                UpdateMeshVertices();

                mesh.vertices = meshVertices;
                mesh.triangles = meshTriangles;
                mesh.RecalculateBounds();
                filter.sharedMesh = mesh;

                renderer.sharedMaterial = material;
                renderer.shadowCastingMode = ShadowCastingMode.Off;
                renderer.receiveShadows = false;
                renderer.allowOcclusionWhenDynamic = false;
            }

            private int Index(int column, int row)
            {
                return row * (columns + 1) + column;
            }

            private void AddConstraint(int a, int b, float stiffness)
            {
                DistanceConstraint constraint = new DistanceConstraint();
                constraint.A = a;
                constraint.B = b;
                constraint.RestLength = Vector3.Distance(
                    restPositions[a], restPositions[b]);
                constraint.Stiffness = stiffness;
                constraints.Add(constraint);
            }

            private void BuildConstraints()
            {
                for (int row = 0; row <= rows; row++)
                {
                    for (int column = 0; column <= columns; column++)
                    {
                        int current = Index(column, row);

                        if (column < columns)
                            AddConstraint(current, Index(column + 1, row), 0.88f);

                        if (row < rows)
                            AddConstraint(current, Index(column, row + 1), 0.88f);

                        if (column < columns && row < rows)
                        {
                            AddConstraint(current, Index(column + 1, row + 1), 0.58f);
                            AddConstraint(Index(column + 1, row),
                                Index(column, row + 1), 0.58f);
                        }

                        // Bend constraints keep the net from folding into sharp
                        // creases while still allowing a broad impact bulge.
                        if (column + 2 <= columns)
                            AddConstraint(current, Index(column + 2, row), 0.18f);
                        if (row + 2 <= rows)
                            AddConstraint(current, Index(column, row + 2), 0.18f);
                    }
                }
            }

            private void AddRibbon(int a, int b, Vector3 perpendicular)
            {
                RibbonLink link = new RibbonLink();
                link.A = a;
                link.B = b;
                link.Perpendicular = perpendicular.normalized;
                ribbons.Add(link);
            }

            private void BuildRibbons(
                Vector3 horizontalPerpendicular,
                Vector3 verticalPerpendicular)
            {
                for (int row = 0; row <= rows; row++)
                {
                    for (int column = 0; column < columns; column++)
                        AddRibbon(Index(column, row), Index(column + 1, row),
                            horizontalPerpendicular);
                }

                for (int column = 0; column <= columns; column++)
                {
                    for (int row = 0; row < rows; row++)
                        AddRibbon(Index(column, row), Index(column, row + 1),
                            verticalPerpendicular);
                }
            }

            private int[] BuildTriangleIndices(int ribbonCount)
            {
                int[] triangles = new int[ribbonCount * 12];
                for (int i = 0; i < ribbonCount; i++)
                {
                    int vertex = i * 4;
                    int triangle = i * 12;

                    // Both windings make the thin wire ribbons visible from
                    // inside and outside the goal with back-face culling enabled.
                    triangles[triangle] = vertex;
                    triangles[triangle + 1] = vertex + 1;
                    triangles[triangle + 2] = vertex + 2;
                    triangles[triangle + 3] = vertex;
                    triangles[triangle + 4] = vertex + 2;
                    triangles[triangle + 5] = vertex + 3;
                    triangles[triangle + 6] = vertex + 2;
                    triangles[triangle + 7] = vertex + 1;
                    triangles[triangle + 8] = vertex;
                    triangles[triangle + 9] = vertex + 3;
                    triangles[triangle + 10] = vertex + 2;
                    triangles[triangle + 11] = vertex;
                }
                return triangles;
            }

            public void ApplyImpact(
                Vector3 hitPoint, Vector3 impulseVelocity, float frameTime)
            {
                const float influenceRadius = 1.42f;
                float radiusSquared = influenceRadius * influenceRadius;
                int impactedNodes = 0;

                for (int i = 0; i < positions.Length; i++)
                {
                    if (pinned[i])
                        continue;

                    float distanceSquared = (positions[i] - hitPoint).sqrMagnitude;
                    if (distanceSquared >= radiusSquared)
                        continue;

                    float normalizedDistance = Mathf.Sqrt(distanceSquared) /
                        influenceRadius;
                    float weight = 1f - normalizedDistance;
                    weight = weight * weight * (3f - 2f * weight);

                    Vector3 localImpulse = impulseVelocity * weight;
                    previousPositions[i] -= localImpulse * frameTime;
                    impactedNodes++;
                }

                // Untouched panels remain completely idle. A new hit wakes only
                // the panels whose free vertices were inside the impact radius.
                if (impactedNodes > 0)
                {
                    isSimulating = true;
                    settledSubsteps = 0;
                }
            }

            public void Simulate(float deltaTime)
            {
                if (!isSimulating)
                    return;

                float damping = Mathf.Exp(-2.15f * deltaTime);
                Vector3 gravity = Vector3.down * 0.85f;
                float deltaTimeSquared = deltaTime * deltaTime;

                for (int i = 0; i < positions.Length; i++)
                {
                    if (pinned[i])
                    {
                        positions[i] = restPositions[i];
                        previousPositions[i] = restPositions[i];
                        continue;
                    }

                    Vector3 current = positions[i];
                    Vector3 velocity = (current - previousPositions[i]) * damping;
                    previousPositions[i] = current;
                    positions[i] = current + velocity + gravity * deltaTimeSquared;
                }

                // Position-based spring constraints are stable for a light net
                // and avoid spawning hundreds of Rigidbody/Joint GameObjects.
                const int solverIterations = 5;
                for (int iteration = 0; iteration < solverIterations; iteration++)
                {
                    for (int i = 0; i < constraints.Count; i++)
                    {
                        DistanceConstraint constraint = constraints[i];
                        Vector3 delta = positions[constraint.B] -
                            positions[constraint.A];
                        float distance = delta.magnitude;
                        if (distance < 0.0001f)
                            continue;

                        float difference =
                            (distance - constraint.RestLength) / distance;
                        Vector3 correction = delta *
                            (difference * constraint.Stiffness);

                        bool fixedA = pinned[constraint.A];
                        bool fixedB = pinned[constraint.B];

                        if (fixedA && fixedB)
                            continue;
                        if (fixedA)
                            positions[constraint.B] -= correction;
                        else if (fixedB)
                            positions[constraint.A] += correction;
                        else
                        {
                            positions[constraint.A] += correction * 0.5f;
                            positions[constraint.B] -= correction * 0.5f;
                        }
                    }

                    // Never allow numerical drift at the goal-frame anchors.
                    for (int i = 0; i < positions.Length; i++)
                    {
                        if (pinned[i])
                            positions[i] = restPositions[i];
                    }
                }

                float maxDisplacementSquared = 0f;
                for (int i = 0; i < positions.Length; i++)
                {
                    if (pinned[i])
                        continue;

                    float displacementSquared =
                        (positions[i] - previousPositions[i]).sqrMagnitude;
                    if (displacementSquared > maxDisplacementSquared)
                        maxDisplacementSquared = displacementSquared;
                }

                float sleepDisplacementSquared =
                    SleepDisplacementPerStep * SleepDisplacementPerStep;
                if (maxDisplacementSquared <= sleepDisplacementSquared)
                    settledSubsteps++;
                else
                    settledSubsteps = 0;

                if (settledSubsteps >= SleepSubsteps)
                {
                    isSimulating = false;
                    // Discard residual Verlet velocity but retain the settled net
                    // shape. The next ball impact will wake this panel again.
                    for (int i = 0; i < positions.Length; i++)
                    {
                        if (!pinned[i])
                            previousPositions[i] = positions[i];
                    }
                }

                meshDirty = true;
            }

            private void UpdateMeshVertices()
            {
                for (int i = 0; i < ribbons.Count; i++)
                {
                    RibbonLink link = ribbons[i];
                    Vector3 offset = link.Perpendicular * (wireWidth * 0.5f);
                    Vector3 a = positions[link.A];
                    Vector3 b = positions[link.B];
                    int vertex = i * 4;

                    meshVertices[vertex] = a - offset;
                    meshVertices[vertex + 1] = a + offset;
                    meshVertices[vertex + 2] = b + offset;
                    meshVertices[vertex + 3] = b - offset;
                }
            }

            public void UpdateMesh()
            {
                if (!meshDirty)
                    return;

                UpdateMeshVertices();
                mesh.vertices = meshVertices;
                mesh.RecalculateBounds();
                meshDirty = false;
            }

            public void Dispose()
            {
                if (mesh != null)
                    UnityEngine.Object.Destroy(mesh);
            }
        }
    }
}
