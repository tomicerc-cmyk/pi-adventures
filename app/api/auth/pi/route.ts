import { NextRequest, NextResponse } from "next/server"

interface PiUserInfo {
  uid: string
  username: string
}

export async function POST(request: NextRequest) {
  try {
    const { accessToken } = await request.json()

    if (!accessToken || typeof accessToken !== "string") {
      return NextResponse.json(
        { error: "Missing or invalid access token" },
        { status: 400 }
      )
    }

    // Validate the access token by calling Pi Network API
    const piResponse = await fetch("https://api.minepi.com/v2/me", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    })

    if (!piResponse.ok) {
      console.error("[Pi Auth] Token validation failed:", piResponse.status)
      return NextResponse.json(
        { error: "Invalid Pi Network access token" },
        { status: 401 }
      )
    }

    const piUser: PiUserInfo = await piResponse.json()

    // Token is valid - return the validated user info
    // In a production app, you would create a session here
    return NextResponse.json({
      success: true,
      user: {
        uid: piUser.uid,
        username: piUser.username,
      },
    })
  } catch (error) {
    console.error("[Pi Auth] Error validating token:", error)
    return NextResponse.json(
      { error: "Failed to validate Pi Network token" },
      { status: 500 }
    )
  }
}
