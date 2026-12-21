import mongoose from 'mongoose'

const message=new mongoose.Schema({
    messaage: {type:String},
    user:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"User"
    }
},{timestamps:true})


export default mongoose.Schema({})