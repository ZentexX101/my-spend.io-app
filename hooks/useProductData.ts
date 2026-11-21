import { useLogTotal } from "@/hooks/useLogParams";
// Product Log pagination is independent of full-collection Overview and ID detail reads.
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthContexProvider";
import {
  getProduct,
  getProducts,
  type ProductParams,
} from "@/api/apis/productService";
import { productRecord } from "@/api/apis/productService";
import { alarmSetup, getCategoryAlarms } from "@/api/apis/alarmService";
import { useCatalogOptions } from "@/providers/CatalogProvider";
import { PRODUCT_CATEGORY_OPTIONS } from "@/utils/constants/product";
export function useProductLog(params: ProductParams) {
  const { user, isLoading } = useAuth();
  const request = { ...params, page: params.page ?? 1, limit: 10 };
  const query = useQuery({
    queryKey: ["products", user?.userId, "log", request],
    enabled: !!user?.userId && !isLoading,
    queryFn: ({ signal }) => getProducts(user!.userId, request, signal),
  });
  const total = useLogTotal(user?.userId, request, query.data?.totalProducts);
  return { ...query, total, request };
}
export function useProductDetail(id?: string) {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: ["products", user?.userId, "detail", id],
    enabled: !!user && !!id && !isLoading,
    queryFn: ({ signal }) => getProduct(id!, signal),
  });
}
// Details/Edit do not wait for every collection page to hydrate; alarm history shares the provider cache key.
export function useSavedProduct(id?: string) {
  const { user, isLoading } = useAuth();
  const detail = useProductDetail(id);
  const categories = useCatalogOptions("Product", PRODUCT_CATEGORY_OPTIONS);
  const alarms = useQuery({
    queryKey: ["productAlarms", user?.userId],
    enabled: !!user && !isLoading,
    queryFn: ({ signal }) => getCategoryAlarms("product", signal),
  });
  return {
    entry: detail.data
      ? {
          ...productRecord(detail.data, categories),
          alert: alarmSetup(
            (alarms.data || []).filter(
              (row) => row.notificationOf === detail.data.productId,
            ),
          ),
        }
      : null,
    loading: detail.isPending || alarms.isPending,
    error: detail.error || alarms.error,
    refetch: () => {
      void detail.refetch();
      void alarms.refetch();
    },
  };
}
