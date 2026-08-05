import MemberDetailClient from "./MemberDetailClient";

const USER_IDS = [
  "c78722c9-cd7c-4675-b2f5-2a1991d18759",
  "1934cccb-c353-40a5-8bd6-eac9d996d94a",
  "038674dd-336a-4a6a-9068-b93dd2bfdfd2",
  "91b6eb5c-94ca-47f0-aa89-992c4eccf60a",
  "a891f5e2-2cfb-459a-b9c7-a291d0563ca1",
  "53e3f010-1b4f-461a-93ab-6f69ed8d098c",
  "417d1604-11c4-4134-8e43-40766e7a7ffc",
  "0d66c471-6786-4f35-b1f4-0df740ccee31",
];

export function generateStaticParams() {
  return USER_IDS.map((id) => ({ id }));
}

export default function Page() {
  return <MemberDetailClient />;
}