// src/services/undo-redo-service.ts
import type { ReceiptItem } from '../types/shared-types';

export interface Command {
  execute(): void;
  undo(): void;
  description: string;
}

export interface ReceiptState {
  receipt: {
    ai_merchant?: string;
    ai_date?: string;
  } | null;
  items: ReceiptItem[];
}

class CommandHistory {
  private history: Command[] = [];
  private currentIndex: number = -1;
  private maxSize: number = 50; // 限制历史记录的最大数量

  // 提供公共方法来访问内部状态
  getCurrentIndex(): number {
    return this.currentIndex;
  }

  getHistoryLength(): number {
    return this.history.length;
  }

  executeCommand(command: Command): void {
    try {
      // 执行命令
      command.execute();
      
      // 清除当前位置之后的历史（如果有的话）
      this.history = this.history.slice(0, this.currentIndex + 1);
      
      // 添加新命令到历史
      this.history.push(command);
      
      // 更新当前位置
      this.currentIndex++;
      
      // 限制历史记录大小
      if (this.history.length > this.maxSize) {
        this.history.shift(); // 移除最老的记录
        this.currentIndex--;
      }
    } catch (error) {
      console.error('Error executing command:', error);
    }
  }

  undo(): boolean {
    if (this.canUndo()) {
      try {
        const command = this.history[this.currentIndex];
        command.undo();
        this.currentIndex--;
        return true;
      } catch (error) {
        console.error('Error during undo operation:', error);
        return false;
      }
    }
    return false;
  }

  redo(): boolean {
    if (this.canRedo()) {
      try {
        this.currentIndex++;
        const command = this.history[this.currentIndex];
        command.execute();
        return true;
      } catch (error) {
        console.error('Error during redo operation:', error);
        this.currentIndex--; // 回滚索引
        return false;
      }
    }
    return false;
  }

  canUndo(): boolean {
    return this.currentIndex >= 0;
  }

  canRedo(): boolean {
    return this.currentIndex < this.history.length - 1;
  }

  clear(): void {
    this.history = [];
    this.currentIndex = -1;
  }

  getHistory(): { command: Command; index: number; isCurrent: boolean }[] {
    return this.history.map((command, index) => ({
      command,
      index,
      isCurrent: index === this.currentIndex
    }));
  }
}

// 实现具体的命令类
export class UpdateReceiptMerchantCommand implements Command {
  private previousMerchant: string | undefined;
  private newMerchant: string | undefined;

  constructor(
    private receipt: { ai_merchant?: string; ai_date?: string } | null,
    newMerchant: string | undefined
  ) {
    this.previousMerchant = receipt?.ai_merchant;
    this.newMerchant = newMerchant;
  }

  execute(): void {
    if (this.receipt) {
      this.receipt.ai_merchant = this.newMerchant;
    }
  }

  undo(): void {
    if (this.receipt) {
      this.receipt.ai_merchant = this.previousMerchant;
    }
  }

  get description(): string {
    return `Update merchant from "${this.previousMerchant}" to "${this.newMerchant}"`;
  }
}

export class UpdateReceiptDateCommand implements Command {
  private previousDate: string | undefined;
  private newDate: string | undefined;

  constructor(
    private receipt: { ai_merchant?: string; ai_date?: string } | null,
    newDate: string | undefined
  ) {
    this.previousDate = receipt?.ai_date;
    this.newDate = newDate;
  }

  execute(): void {
    if (this.receipt) {
      this.receipt.ai_date = this.newDate;
    }
  }

  undo(): void {
    if (this.receipt) {
      this.receipt.ai_date = this.previousDate;
    }
  }

  get description(): string {
    return `Update date from "${this.previousDate}" to "${this.newDate}"`;
  }
}

export class UpdateItemNameCommand implements Command {
  private previousName: string;
  private newName: string;
  private previousOverrideStatus: number;

  constructor(
    private item: ReceiptItem,
    newName: string
  ) {
    this.previousName = item.user_name || item.ai_name || item.name || '';
    this.newName = newName;
    this.previousOverrideStatus = item.override_name ? 1 : 0;
  }

  execute(): void {
    // 保存原始值
    const originalUserName = this.item.user_name;
    const originalName = this.item.name;
    
    // 更新值
    if (!this.item.user_name) {
      // 如果之前没有用户名称，则设置为覆盖状态
      (this.item as any).override_name = 1;
    }
    (this.item as any).user_name = this.newName;
    (this.item as any).name = this.newName; // 更新显示名称
  }

  undo(): void {
    // 恢复原始值
    if (this.previousOverrideStatus === 0) {
      // 如果之前没有覆盖，则清除用户名称和覆盖状态
      (this.item as any).override_name = 0;
      (this.item as any).user_name = undefined;
    } else {
      (this.item as any).user_name = this.previousName;
    }
    (this.item as any).name = this.previousName; // 恢复显示名称
  }

  get description(): string {
    return `Update item name from "${this.previousName}" to "${this.newName}"`;
  }
}

export class UpdateItemAmountCommand implements Command {
  private previousAmount: number | undefined;
  private newAmount: number;
  private previousOverrideStatus: number;

  constructor(
    private item: ReceiptItem,
    newAmount: number
  ) {
    this.previousAmount = item.user_amount;
    this.newAmount = newAmount;
    this.previousOverrideStatus = item.override_amount ? 1 : 0;
  }

  execute(): void {
    // 保存原始值
    const originalUserAmount = this.item.user_amount;
    const originalAiAmount = this.item.ai_amount;
    
    // 更新值
    if (!this.item.user_amount) {
      // 如果之前没有用户金额，则设置为覆盖状态
      (this.item as any).override_amount = 1;
    }
    (this.item as any).user_amount = this.newAmount;
    (this.item as any).ai_amount = this.newAmount; // 更新显示金额
  }

  undo(): void {
    // 恢复原始值
    if (this.previousOverrideStatus === 0) {
      // 如果之前没有覆盖，则清除用户金额和覆盖状态
      (this.item as any).override_amount = 0;
      (this.item as any).user_amount = undefined;
    } else {
      (this.item as any).user_amount = this.previousAmount;
    }
    (this.item as any).ai_amount = this.previousAmount; // 恢复显示金额
  }

  get description(): string {
    return `Update item amount from "${this.previousAmount}" to "${this.newAmount}"`;
  }
}

export class DeleteItemCommand implements Command {
  private item: ReceiptItem | null = null;
  private itemIndex: number;
  private itemsArray: ReceiptItem[];

  constructor(
    itemsArray: ReceiptItem[],
    itemToDelete: ReceiptItem
  ) {
    this.itemsArray = itemsArray;
    this.item = { ...itemToDelete }; // 创建副本
    this.itemIndex = itemsArray.findIndex(item => item.id === itemToDelete.id);
  }

  execute(): void {
    if (this.itemIndex !== -1) {
      this.itemsArray.splice(this.itemIndex, 1);
    }
  }

  undo(): void {
    if (this.item) {
      this.itemsArray.splice(this.itemIndex, 0, this.item);
    }
  }

  get description(): string {
    return `Delete item "${this.item?.name}"`;
  }
}

export class AddItemCommand implements Command {
  private newItem: ReceiptItem;
  private itemsArray: ReceiptItem[];
  private addedIndex: number = -1;

  constructor(
    itemsArray: ReceiptItem[],
    newItem: ReceiptItem
  ) {
    this.itemsArray = itemsArray;
    this.newItem = { ...newItem }; // 创建副本
  }

  execute(): void {
    this.addedIndex = this.itemsArray.length;
    this.itemsArray.push(this.newItem);
  }

  undo(): void {
    if (this.addedIndex !== -1 && this.addedIndex < this.itemsArray.length) {
      this.itemsArray.splice(this.addedIndex, 1);
    }
  }

  get description(): string {
    return `Add item "${this.newItem.name}"`;
  }
}

// 全局命令历史实例
export const commandHistory = new CommandHistory();