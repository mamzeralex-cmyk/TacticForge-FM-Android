using UnityEngine;

namespace TacticForge.Unity3D
{
    /// <summary>
    /// Sends the real contact point and incoming ball velocity to the lightweight
    /// deformable goal-net mesh whenever the ball hits a net collision surface.
    /// </summary>
    [DisallowMultipleComponent]
    public sealed class PrototypeGoalNetCollisionRelay : MonoBehaviour
    {
        private PrototypeGoalNet goalNet;

        public void Initialize(PrototypeGoalNet targetNet)
        {
            goalNet = targetNet;
        }

        private void OnCollisionEnter(Collision collision)
        {
            if (goalNet == null || collision == null || collision.contactCount == 0)
                return;

            Vector3 incomingVelocity = collision.relativeVelocity;
            if (incomingVelocity.sqrMagnitude < 0.01f && collision.rigidbody != null)
                incomingVelocity = collision.rigidbody.velocity;

            if (incomingVelocity.sqrMagnitude < 0.01f)
                return;

            Vector3 contactPoint = collision.GetContact(0).point;
            goalNet.ApplyImpact(contactPoint, incomingVelocity);
            Debug.Log("[TF3D][NET] Physical net collision relayed at " +
                contactPoint + ", speed=" + incomingVelocity.magnitude.ToString("0.0") + ".");
        }
    }
}
