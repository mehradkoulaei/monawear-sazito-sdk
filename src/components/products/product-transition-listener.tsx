"use client";

import { useEffect } from "react";
import { watchProductTransitions } from "@/lib/product-transition";

export function ProductTransitionListener() {
  useEffect(watchProductTransitions, []);
  return null;
}
