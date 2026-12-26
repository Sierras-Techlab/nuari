import { Module } from '@nestjs/common';
import { OrganizationsModule } from '../organizations/organizations.module.js';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module.js';
import { HospitalityController } from './hospitality.controller.js';
import { HospitalityService } from './hospitality.service.js';

@Module({
  imports: [OrganizationsModule, SubscriptionsModule],
  controllers: [HospitalityController],
  providers: [HospitalityService],
})
export class HospitalityModule {}
