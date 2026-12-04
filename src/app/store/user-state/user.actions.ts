import { IChangePasswordRequest, ILoginRequest, IRegisterRequest, IResendCodeRequest, ISendPasswordResetRequest, IUpdateRequest, IVerifyEmailRequest } from "../../features/auth/models/auth.models";

export class FetchUser {
  static readonly type = '[Auth] Fetch User';
}
export class RegisterUser {
  static readonly type = '[Auth] Register';
  constructor(public payload: IRegisterRequest) {}
}

export class LoginUser {
  static readonly type = '[Auth] Login';
  constructor(public payload: ILoginRequest) {}
}

export class VerifyEmail {
  static readonly type = '[Auth] Verify Email';
  constructor(public payload: IVerifyEmailRequest) {}
}

export class ResendVerificationCode {
  static readonly type = '[Auth] Resend Verification Code';
  constructor(public payload: IResendCodeRequest) {}
}

export class ForgetPassword {
  static readonly type = '[Auth] Send Password Reset';
  constructor(public payload: ISendPasswordResetRequest) {}
}

export class ResetPassword {
  static readonly type = '[Auth] Change Password';
  constructor(public payload: IChangePasswordRequest, public token: string) {}
}

export class LogOut {
  static readonly type = '[Auth] Log Out';
}

export class UpdateUser {
  static readonly type = '[User] Update User';
  constructor(public payload: IUpdateRequest) {}
}

/** Salon fields needed to show a favorite in the profile list right away */
export interface FavoriteSalonSummary {
  id: number;
  englishName: string;
  georgianName: string;
  pictures: string[];
  location: string;
}

export class ToggleFavorite {
  static readonly type = '[User] Toggle Favorite';
  constructor(public salon: FavoriteSalonSummary) {}
}


/** Re-reads the signed-in user from the API quietly (no spinner), e.g. after editing the master profile */
export class RefreshUser {
  static readonly type = '[User] Refresh';
}
