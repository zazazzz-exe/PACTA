// What to tell the user for each verification result. The reason codes come from
// the server (api/_lib/kyc) and carry no personal data.

export interface KycMessage {
  title: string;
  body: string;
}

const REJECTED: Record<string, KycMessage> = {
  id_already_used: {
    title: 'This ID is already in use',
    body: 'This ID already verifies another wallet. Connect that wallet, then link this one from your Profile.',
  },
  session_expired: {
    title: 'Your verification link expired',
    body: 'It was not finished in time. Start again, it only takes a couple of minutes.',
  },
  document_expired: {
    title: 'Your document has expired',
    body: 'Try again with an ID that is still valid.',
  },
};

const PENDING: Record<string, KycMessage> = {
  not_finished: {
    title: 'Verification is not finished',
    body: 'We have not received a result yet. If you just finished, check again in a moment. If you left early, start again.',
  },
};

export function rejectedMessage(reason: string | null): KycMessage {
  return (
    REJECTED[reason ?? ''] ?? {
      title: 'Verification did not pass',
      body: 'We could not verify your identity from what was submitted. You can try again with a clearer document.',
    }
  );
}

export function pendingMessage(reason: string | null): KycMessage {
  return (
    PENDING[reason ?? ''] ?? {
      title: 'Verification under review',
      body: 'Your documents are being reviewed. This usually takes a few minutes. You can close this page and come back.',
    }
  );
}
