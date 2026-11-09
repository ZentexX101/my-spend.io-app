// Reads the shared memory-only Product store.
import { ProductPreviewContext } from "@/providers/ProductPreviewProvider";
import { useContext } from "react";

export function useProductPreview() {
  const context = useContext(ProductPreviewContext);

  if (!context) {
    throw new Error(
      "useProductPreview must be used within ProductPreviewProvider",
    );
  }

  return context;
}
