import { useEffect, useState } from "react";

const OfflineIndicator = () => {
  const [offline, setOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const goOffline = () => setOffline(true);
    const goOnline  = () => setOffline(false);
    window.addEventListener("offline", goOffline);
    window.addEventListener("online",  goOnline);
    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online",  goOnline);
    };
  }, []);

  if (!offline) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-50 bg-yellow-500 text-white text-center text-xs font-semibold py-2 flex items-center justify-center gap-2 shadow-md">
      <span>📡</span>
      You're offline — showing cached data. Some features may be unavailable.
    </div>
  );
};

export default OfflineIndicator;
