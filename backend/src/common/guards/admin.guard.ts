import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { JwtPayload } from '../current-user.decorator';

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly db: DatabaseService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user = request.user as JwtPayload;
    const profile = this.db.db
      .prepare('SELECT id FROM admin_profiles WHERE user_id = ?')
      .get(user.sub);
    if (!profile) {
      throw new ForbiddenException('Необходимо зарегистрировать бизнес');
    }
    return true;
  }
}
