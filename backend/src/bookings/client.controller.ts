import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { BookingsService } from './bookings.service';
import { BookingDto } from '../common/dto/booking.dto';
import { CurrentUser, JwtPayload } from '../common/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';

@ApiTags('Bookings')
@Controller('client')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('jwt')
export class ClientController {
  constructor(private readonly bookings: BookingsService) {}

  @Get('bookings')
  @ApiOperation({ summary: 'Все записи клиента (у всех администраторов)' })
  @ApiResponse({ status: 200, type: [BookingDto] })
  findAll(@CurrentUser() user: JwtPayload): BookingDto[] {
    return this.bookings.findByClient(user.sub);
  }
}
