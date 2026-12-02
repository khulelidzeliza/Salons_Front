import { Selector } from '@ngxs/store';
import { IUser, IUserStore } from './user.model';
import { UserState } from './user.state';


export class UserSelectors {
  @Selector([UserState])
  static getUser(state: IUserStore): IUser | null {
    return state.user;
  }

  @Selector([UserState])
  static isLoading(state: IUserStore): boolean {
    return state.loading;
  }
  @Selector([UserState])
  static isAuthorized(state: IUserStore): boolean {
    return state.user !== null;
  }
  /** ids of the salons the signed-in user has hearted */
  @Selector([UserState])
  static favoriteSalonIds(state: IUserStore): Set<number> {
    return new Set((state.user?.favorites ?? []).map(f => Number(f.salonId)));
  }

  @Selector([UserState])
  static getUserId(state: IUserStore): number | null {
    return state.user ? state.user.id : null;
  }

}
