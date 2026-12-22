export async function POST() {
  return Response.json(
    {
      message:
        "Rejected Cash Advances cannot be edited or resubmitted. Start a new request.",
    },
    { status: 410 },
  );
}
