import { useEffect } from "react";
import { createRouter, Link, useRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

/** One screen failing must never strand someone: retry it, or leave it. */
function RouteError({ error, reset }: { error: unknown; reset: () => void }) {
  const router = useRouter();
  useEffect(() => {
    // Remove the launch cover's colour if the very first screen is the one that failed.
    document.documentElement.classList.remove("booting");
    console.error(error);
  }, [error]);
  const button = "pressable inline-flex h-12 items-center rounded-xl px-5 text-[14px] font-bold";
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-6 text-center text-foreground">
      <div className="max-w-sm">
        <h1 className="text-[26px] font-extrabold tracking-[-0.04em]">This page stopped working</h1>
        <p className="mt-2 text-[15px] text-muted-foreground">
          Your data is safe on this phone. Try again, or go back to Home.
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <button
            type="button"
            className={`${button} bg-primary text-primary-foreground`}
            onClick={() => {
              reset();
              void router.invalidate();
            }}
          >
            Try again
          </button>
          <Link to="/" className={`${button} bg-surface`}>
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

export const getRouter = () => {
  return createRouter({
    routeTree,
    scrollRestoration: true,
    // Fetch a screen's code on touch-down, so it is there when the finger lifts.
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
    defaultErrorComponent: RouteError,
  });
};
