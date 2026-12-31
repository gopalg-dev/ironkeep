import { useRouter } from 'expo-router'

/** Both the setup form and the restore preview live on the root stack. */
export function useCompleteSetup() {
  const router = useRouter()
  return () => {
    // Pop the preview and picker first, then replace the initial setup route.
    if (router.canDismiss()) router.dismissAll()
    router.replace('/')
  }
}
