using UnityEngine;

namespace TacticForge.Unity3D
{
    /// <summary>
    /// Forwards physical ball collisions to the match controller. The controller
    /// decides whether the contact is a goalkeeper save; frame and turf contacts
    /// are resolved by Unity's Rigidbody solver.
    /// </summary>
    [DisallowMultipleComponent]
    public sealed class PrototypeBallCollisionRelay : MonoBehaviour
    {
        private PrototypeMatchController matchController;

        public void Initialize(PrototypeMatchController controller)
        {
            matchController = controller;
        }

        private void OnCollisionEnter(Collision collision)
        {
            if (matchController != null && collision != null)
                matchController.HandleBallCollision(collision);
        }
    }
}
