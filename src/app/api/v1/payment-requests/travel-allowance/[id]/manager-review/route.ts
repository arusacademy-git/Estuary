export async function POST() {
  return Response.json(
    { message: "Travel Allowance has no Manager approval stage." },
    { status: 410 },
  );
}
