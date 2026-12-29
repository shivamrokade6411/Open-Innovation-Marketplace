"use strict";
/*
 * Purpose: MongoDB connection bootstrap.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.connectDatabase = connectDatabase;
const mongoose_1 = __importDefault(require("mongoose"));
async function connectDatabase() {
    const uri = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/oim';
    const isProduction = process.env.NODE_ENV === 'production';
    await mongoose_1.default.connect(uri, {
        autoIndex: !isProduction,
        serverSelectionTimeoutMS: 10000
    });
}
