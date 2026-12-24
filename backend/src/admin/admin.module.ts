import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module';
import { AdminService } from './admin.service';
import { AdminController } from './admin.controller';
import { AdminRegisterController } from './admin-register.controller';

@Module({
  imports: [UsersModule],
  controllers: [AdminRegisterController, AdminController],
  providers: [AdminService],
  exports: [AdminService],
})
export class AdminModule {}
