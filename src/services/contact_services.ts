const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export interface ContactInquiryPayload {
    full_name: string;
    email: string;
    phone: string;
    subject: string;
    message: string;
}

export interface ContactInquiryResponse {
    id: string;
    full_name: string;
    email: string;
    phone: string | null;
    subject: string;
    message: string;
}


export const createContactInquiry = async (
    payload: ContactInquiryPayload
): Promise<ContactInquiryResponse> => {
    const response = await fetch(`${API_BASE_URL}/contact/`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => null);

        throw new Error(
            errorData?.detail || "Unable to submit your inquery. Please try again."
        );
    }
    return response.json()
};