export async function POST() {
  return Response.json(
    {
      message:
        "Rejected Petty Cash requests cannot be edited or resubmitted. Start a new request.",
    },
    { status: 410 },
  );
}