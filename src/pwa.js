export async function registerOfflineShell(onError) {
  if (!("serviceWorker" in navigator)) return null;

  try {
    return await navigator.serviceWorker.register("/service-worker.js");
  } catch (error) {
    console.error("Penyimpanan halaman offline gagal diaktifkan.", error);
    onError?.(error);
    return null;
  }
}
