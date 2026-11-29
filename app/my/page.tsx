import type { Metadata } from "next";
import { MyPage } from "@/components/auth/my-page";

export const metadata: Metadata = { title: "내 식재료 | 食널" };

export default function MyItemsPage() {
  return <MyPage />;
}
