import mongoose from "mongoose";


const expenseSchema=new mongoose.Schema({
    price:{type:Number,required:true},
    title:{type:String,required:true,default:"unclassified"},
    note: {type:String},

    

    user:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"User"
    }
},{timestamps:true})


export default mongoose.model('Expense',expenseSchema)