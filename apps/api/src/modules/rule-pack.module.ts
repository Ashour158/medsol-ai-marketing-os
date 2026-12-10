// Blueprint: E53/WF106
import {Module} from '@nestjs/common';
import {RulePackController} from '../controllers/rule-pack.controller.js';
import {RulePackService} from '../rule-pack.service.js';

/** Part XVII XVII.7 pack substrate (the database client comes from the global providers module). */
@Module({controllers:[RulePackController],providers:[RulePackService]})
export class RulePackModule{}
