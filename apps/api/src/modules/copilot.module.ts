// Blueprint: WF96
import {Module} from '@nestjs/common';
import {CopilotController} from '../controllers/copilot.controller.js';
import {CopilotService} from '../copilot.service.js';

/** v2.8 Part XIV WF96 marketing co-pilot (owning services come from the global MarketingProvidersModule). */
@Module({controllers:[CopilotController],providers:[CopilotService]})
export class CopilotModule{}
