using UnityEngine;

namespace TacticForge.Unity3D
{
    /// <summary>
    /// Lives on the Animator GameObject (Animation Events and
    /// OnAnimatorMove only dispatch to components sharing the Animator's
    /// GameObject). Forwards the CMU clip's root-motion deltas and its
    /// foot-contact Animation Events to the PlayableFootballerController,
    /// which owns the player root. Added only to the training player;
    /// match/test scenes keep applyRootMotion=false and never see it.
    /// </summary>
    [DisallowMultipleComponent]
    public sealed class CmuRunMotionDriver : MonoBehaviour
    {
        public PlayableFootballerController Controller;

        public void OnAnimatorMove()
        {
            if (Controller != null)
                Controller.OnCmuAnimatorMove(GetComponent<Animator>());
        }

        // Animation Event on the CMU run clip (functionName). The
        // stringParameter is "Right" or "Left" (foot touchdown frame).
        public void OnCmuStepContact(string foot)
        {
            if (Controller != null)
                Controller.OnCmuStepContact(foot);
        }
    }
}
