import { useEffect, useState } from "react";
import { logger } from "@/utils/logger";

export function useLocalStorage<T>(key: string, initialValue: T, parse: (value: unknown) => T) {
  const [value, setValue] = useState(() => {
    try {
      const saved = localStorage.getItem(key);
      return saved ? parse(JSON.parse(saved)) : initialValue;
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      logger.warn("Local preferences are unavailable");
    }
  }, [key, value]);

  return [value, setValue] as const;
}
