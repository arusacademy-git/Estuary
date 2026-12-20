import { auth } from "@/auth";
import { readPettyCashSupportingDocument } from "@/data/payment-requests/petty-cash/prisma-repository";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = (await auth())?.user;
  if (!user) return Response.json({ message: "Sign in to view the supporting document." }, { status: 401 });

  try {
    const result = await readPettyCashSupportingDocument((await params).id, user);
    if (!result) return Response.json({ message: "Supporting document not found." }, { status: 404 });
    return new Response(new Uint8Array(result.bytes), {
      headers: {
        "Content-Type": result.mimeType,
        "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(result.fileName.toWellFormed()).replace(/[!'()*]/g, (character) => "%" + character.charCodeAt(0).toString(16))}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return Response.json({ message: "Supporting document not found." }, { status: 404 });
    }
    console.error("Could not open the Petty Cash supporting document.", error);
    return Response.json({ message: "The supporting document could not be opened." }, { status: 500 });
  }
}
