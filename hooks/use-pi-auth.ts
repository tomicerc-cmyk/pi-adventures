"use client"

import { useState, useCallback, useEffect, useRef } from "react"

// Entry fee and payout amounts in Pi
export const ENTRY_FEE_AMOUNT = 0.25
export const ENTRY_FEE_LABEL = "0.25 TEST PI"
export const PAYOUT_AMOUNT = 1
export const WIN_THRESHOLD = 100 // Coins needed to win

// Sandbox mode from environment variable (default to true for safety)
const PI_SANDBOX = process.env.NEXT_PUBLIC_PI_SANDBOX === "true" || process.env.NEXT_PUBLIC_PI_SANDBOX === undefined

export type PaymentStatus = "idle" | "processing" | "approved" | "completed" | "error"

interface PiUser {
  uid: string
  username: string
}

interface PiAuth {
  user: PiUser
  accessToken: string
}

interface PiPaymentDTO {
  identifier: string
  user_uid: string
  amount: number
  memo: string
  metadata: Record<string, unknown>
  from_address: string
  to_address: string
  direction: "user_to_app" | "app_to_user"
  status: {
    developer_approved: boolean
    transaction_verified: boolean
    developer_completed: boolean
    cancelled: boolean
    user_cancelled: boolean
  }
  transaction: {
    txid: string
    verified: boolean
    _link: string
  } | null
  created_at: string
  network: "Pi Testnet" | "Pi Mainnet"
}

declare global {
  interface Window {
    Pi?: {
      init: (options: { version: string; sandbox?: boolean }) => Promise<void>
      authenticate: (
        scopes: string[],
        onIncompletePaymentFound: (payment: PiPaymentDTO) => void
      ) => Promise<PiAuth>
      createPayment: (
        paymentData: {
          amount: number
          memo: string
          metadata: Record<string, unknown>
        },
        callbacks: {
          onReadyForServerApproval: (paymentId: string) => void
          onReadyForServerCompletion: (paymentId: string, txid: string) => void
          onCancel: (paymentId: string) => void
          onError: (error: Error, payment?: PiPaymentDTO) => void
        }
      ) => void
    }
  }
}

export function usePiAuth() {
  const [user, setUser] = useState<PiUser | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isInitializing, setIsInitializing] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("idle")
  const [paymentError, setPaymentError] = useState<string | null>(null)
  const [sdkReady, setSdkReady] = useState(false)
  
  const hasAutoAuthenticated = useRef(false)
  const initPromiseRef = useRef<Promise<void> | null>(null)

  // Validate access token with backend
  const validateTokenWithBackend = useCallback(async (accessToken: string): Promise<PiUser | null> => {
    try {
      const response = await fetch("/api/auth/pi", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ accessToken }),
      })

      if (!response.ok) {
        console.error("[Pi Auth] Backend validation failed:", response.status)
        return null
      }

      const data = await response.json()
      if (data.success && data.user) {
        return data.user
      }
      return null
    } catch (err) {
      console.error("[Pi Auth] Error validating token with backend:", err)
      return null
    }
  }, [])

  // Initialize Pi SDK - returns a promise
  const initializePiSdk = useCallback(async (): Promise<boolean> => {
    if (typeof window === "undefined" || !window.Pi) {
      return false
    }

    // If already initializing, wait for the existing promise
    if (initPromiseRef.current) {
      await initPromiseRef.current
      return true
    }

    try {
      // Pi.init returns a Promise - await it fully
      initPromiseRef.current = window.Pi.init({ version: "2.0", sandbox: PI_SANDBOX })
      await initPromiseRef.current
      console.log("[Pi Auth] Pi SDK initialized successfully (sandbox:", PI_SANDBOX, ")")
      setSdkReady(true)
      return true
    } catch (err) {
      console.error("[Pi Auth] Failed to initialize Pi SDK:", err)
      initPromiseRef.current = null
      return false
    }
  }, [])

  // Core authentication function
  const performAuthentication = useCallback(async (): Promise<boolean> => {
    if (!window.Pi) {
      setError("Pi Network SDK not loaded. Please open this app in Pi Browser.")
      return false
    }

    setIsLoading(true)
    setError(null)

    try {
      // Ensure SDK is initialized first
      const initialized = await initializePiSdk()
      if (!initialized) {
        setError("Failed to initialize Pi SDK")
        setIsLoading(false)
        return false
      }

      // Use "username" and "payments" scopes as required
      const scopes = ["username", "payments"]
      
      const authResult = await window.Pi.authenticate(scopes, async (payment) => {
        // Handle incomplete payment found during authentication - never silently ignore
        console.log("[Pi Auth] Incomplete payment found:", payment)
        try {
          const response = await fetch("/api/payments/incomplete", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ payment }),
          })
          if (response.ok) {
            console.log("[Pi Auth] Incomplete payment handled successfully")
          } else {
            console.error("[Pi Auth] Failed to handle incomplete payment")
          }
        } catch (err) {
          console.error("[Pi Auth] Error handling incomplete payment:", err)
        }
      })

      console.log("[Pi Auth] Pi SDK authentication successful, validating with backend...")

      // Validate the access token with our backend
      const validatedUser = await validateTokenWithBackend(authResult.accessToken)
      
      if (validatedUser) {
        setUser(validatedUser)
        console.log("[Pi Auth] Backend validation successful:", validatedUser.username)
        return true
      } else {
        setError("Failed to validate Pi Network session. Please try again.")
        return false
      }
    } catch (err) {
      console.error("[Pi Auth] Pi authentication error:", err)
      setError("Failed to authenticate with Pi Network. Please try again.")
      return false
    } finally {
      setIsLoading(false)
    }
  }, [initializePiSdk, validateTokenWithBackend])

  // Manual sign in function (exposed to UI)
  const signIn = useCallback(async () => {
    await performAuthentication()
  }, [performAuthentication])

  // Auto-authenticate when SDK loads
  useEffect(() => {
    const attemptAutoAuth = async () => {
      // Only attempt once
      if (hasAutoAuthenticated.current) {
        return
      }

      // Wait for Pi SDK to be available
      const waitForSdk = (): Promise<boolean> => {
        return new Promise((resolve) => {
          if (window.Pi) {
            resolve(true)
            return
          }

          let attempts = 0
          const maxAttempts = 50 // 5 seconds max
          const checkInterval = setInterval(() => {
            attempts++
            if (window.Pi) {
              clearInterval(checkInterval)
              resolve(true)
            } else if (attempts >= maxAttempts) {
              clearInterval(checkInterval)
              resolve(false)
            }
          }, 100)
        })
      }

      const sdkAvailable = await waitForSdk()
      
      if (sdkAvailable && !hasAutoAuthenticated.current) {
        hasAutoAuthenticated.current = true
        console.log("[Pi Auth] SDK detected, attempting auto-authentication...")
        await performAuthentication()
      } else if (!sdkAvailable) {
        console.log("[Pi Auth] Pi SDK not available (not in Pi Browser)")
      }
      
      setIsInitializing(false)
    }

    attemptAutoAuth()
  }, [performAuthentication])

  const createEntryPayment = useCallback(async (): Promise<boolean> => {
    if (!window.Pi || !user) {
      setPaymentError("Please sign in first")
      return false
    }

    // Ensure SDK is initialized before creating payment
    const initialized = await initializePiSdk()
    if (!initialized) {
      setPaymentError("Failed to initialize Pi SDK")
      return false
    }

    setPaymentStatus("processing")
    setPaymentError(null)

    return new Promise((resolve) => {
      window.Pi!.createPayment(
        {
          amount: ENTRY_FEE_AMOUNT, // Entry fee in Pi
          memo: `Pi Adventures - Collect ${WIN_THRESHOLD} coins to win ${PAYOUT_AMOUNT} Pi!`,
          metadata: { gameId: "pi-adventures", type: "entry_fee" },
        },
        {
          onReadyForServerApproval: async (paymentId) => {
            console.log("[Pi Payments] Payment ready for server approval:", paymentId)
            try {
              const response = await fetch("/api/payments/approve", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ paymentId }),
              })
              if (response.ok) {
                console.log("[Pi Payments] Payment approved by server")
                setPaymentStatus("approved")
              } else {
                console.error("[Pi Payments] Server approval failed")
                setPaymentStatus("error")
                setPaymentError("Server failed to approve payment")
              }
            } catch (err) {
              console.error("[Pi Payments] Error calling approve API:", err)
              setPaymentStatus("error")
              setPaymentError("Failed to approve payment")
            }
          },
          onReadyForServerCompletion: async (paymentId, txid) => {
            console.log("[Pi Payments] Payment ready for completion:", paymentId, "txid:", txid)
            try {
              const response = await fetch("/api/payments/complete", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ paymentId, txid }),
              })
              if (response.ok) {
                console.log("[Pi Payments] Payment completed by server")
                setPaymentStatus("completed")
                resolve(true)
              } else {
                console.error("[Pi Payments] Server completion failed")
                setPaymentStatus("error")
                setPaymentError("Server failed to complete payment")
                resolve(false)
              }
            } catch (err) {
              console.error("[Pi Payments] Error calling complete API:", err)
              setPaymentStatus("error")
              setPaymentError("Failed to complete payment")
              resolve(false)
            }
          },
          onCancel: (paymentId) => {
            console.log("[Pi Payments] Payment cancelled:", paymentId)
            setPaymentStatus("idle")
            setPaymentError("Payment was cancelled")
            resolve(false)
          },
          onError: (error, payment) => {
            console.error("[Pi Payments] Payment error:", error, payment)
            setPaymentStatus("error")
            setPaymentError(error.message || "Payment failed")
            resolve(false)
          },
        }
      )
    })
  }, [user, initializePiSdk])

  const createWinnerPayout = useCallback(async (): Promise<boolean> => {
    if (!user) {
      console.error("[Pi Payments] Cannot create payout: user not authenticated")
      return false
    }

    setPaymentStatus("processing")
    setPaymentError(null)

    console.log("[Pi Payments] Requesting A2U payout of", PAYOUT_AMOUNT, "Pi to user:", user.username, "uid:", user.uid)

    try {
      const response = await fetch("/api/payments/payout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userUid: user.uid,
          amount: PAYOUT_AMOUNT,
          memo: `Pi Adventures Winner - ${PAYOUT_AMOUNT} Pi reward!`,
        }),
      })

      const data = await response.json()

      if (response.ok && data.success) {
        console.log("[Pi Payments] Payout completed! txid:", data.txid)
        setPaymentStatus("completed")
        return true
      } else if (response.status === 202) {
        // Payment created but transaction not yet confirmed
        console.log("[Pi Payments] Payout created but pending confirmation:", data.paymentId)
        setPaymentStatus("completed")
        return true
      } else {
        console.error("[Pi Payments] Payout failed:", data.error, data.details)
        setPaymentStatus("error")
        setPaymentError(data.error || "Payout failed")
        return false
      }
    } catch (err) {
      console.error("[Pi Payments] Payout request error:", err)
      setPaymentStatus("error")
      setPaymentError("Failed to process payout")
      return false
    }
  }, [user])

  const resetPaymentStatus = useCallback(() => {
    setPaymentStatus("idle")
    setPaymentError(null)
  }, [])

  return {
    user,
    isLoading,
    isInitializing,
    error,
    signIn,
    sdkReady,
    paymentStatus,
    paymentError,
    createEntryPayment,
    createWinnerPayout,
    resetPaymentStatus,
  }
}
