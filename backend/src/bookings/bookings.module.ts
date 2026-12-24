import { Module } from '@nestjs/common';
import { AdminModule } from '../admin/admin.module';
import { SlotsModule } from '../slots/slots.module';
import { UsersModule } from '../users/users.module';
import { WebhooksModule } from '../webhooks/webhooks.module';
import { BookingsController } from './bookings.controller';
import { ClientController } from './client.controller';
import { BookingsService } from './bookings.service';

@Module({
  imports: [AdminModule, SlotsModule, UsersModule, WebhooksModule],
  controllers: [BookingsController, ClientController],
  providers: [BookingsService],
})
export class BookingsModule {}
