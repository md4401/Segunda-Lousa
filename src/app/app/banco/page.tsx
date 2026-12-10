import { BancoView, type BancoSp } from "./view";

export const metadata = { title: "Banco de questões" };

export default async function Banco({ searchParams }: { searchParams: Promise<BancoSp> }) {
  return <BancoView sp={await searchParams} />;
}
