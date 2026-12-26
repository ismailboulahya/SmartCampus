import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getTheme, toggleTheme } from "@/lib/theme";

/** Bascule thème clair / sombre, mémorisée dans localStorage (smartcampus-theme). */
export default function ThemeToggle({ className, size = "icon" }) {
  const [theme, setTheme] = useState(getTheme);
  useEffect(() => {
    setTheme(getTheme());
  }, []);
  const dark = theme === "dark";
  const label = dark ? "Passer en thème clair" : "Passer en thème sombre";
  return (
    <Button
      type="button"
      variant="ghost"
      size={size}
      aria-label={label}
      title={label}
      className={cn("min-h-[44px] min-w-[44px] text-muted-foreground hover:text-foreground", className)}
      onClick={() => setTheme(toggleTheme())}
    >
      {dark ? <Sun className="size-5" aria-hidden="true" /> : <Moon className="size-5" aria-hidden="true" />}
    </Button>
  );
}
