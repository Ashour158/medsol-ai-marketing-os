// Blueprint: E51/WF100/WF101
import {Module} from '@nestjs/common';
import {CustomerPlaneController} from '../controllers/customer-plane.controller.js';
import {CustomerPlaneService} from '../customer-plane.service.js';

/** Part XVII XVII.2 customer and event plane (the database client comes from the global providers module). */
@Module({controllers:[CustomerPlaneController],providers:[CustomerPlaneService]})
export class CustomerPlaneModule{}
